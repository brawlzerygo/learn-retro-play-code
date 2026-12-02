--禁止令
--Prohibition
--Learn Retro goat version: a declared monster can still be Special Summoned from the Deck, GY or banished, but on the field it has no effect and can't attack, per the Goat rulings "may be Special Summoned, but will have no effect and may not attack" (Q&A 04/22/2004, Monster Reborn); its effects in the GY still can't activate (ruling: a declared Sinister Serpent may not be retrieved from the GY).
local s,id=GetID()
function s.initial_effect(c)
	--Activate
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_ACTIVATE)
	e1:SetCode(EVENT_FREE_CHAIN)
	e1:SetTarget(s.target)
	e1:SetOperation(s.activate)
	c:RegisterEffect(e1)
	--forbidden
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_FIELD)
	e2:SetProperty(EFFECT_FLAG_SET_AVAILABLE)
	e2:SetCode(EFFECT_FORBIDDEN)
	e2:SetRange(LOCATION_SZONE)
	e2:SetTargetRange(0x7f,0x7f)
	e2:SetTarget(s.bantg)
	e2:SetLabelObject(e1)
	c:RegisterEffect(e2)
	--2005: a declared monster's effects in the Deck, GY or banished still can't activate
	local e3=Effect.CreateEffect(c)
	e3:SetType(EFFECT_TYPE_FIELD)
	e3:SetProperty(EFFECT_FLAG_PLAYER_TARGET+EFFECT_FLAG_SET_AVAILABLE)
	e3:SetCode(EFFECT_CANNOT_ACTIVATE)
	e3:SetRange(LOCATION_SZONE)
	e3:SetTargetRange(1,1)
	e3:SetLabelObject(e1)
	e3:SetValue(s.aclimit)
	c:RegisterEffect(e3)
end
local OFF_FIELD=LOCATION_DECK|LOCATION_GRAVE|LOCATION_REMOVED
function s.bantg(e,c)
	--2005: a declared monster in the Deck, GY or banished is not forbidden, so it can still be Special Summoned; once on the field it is
	if c:IsMonster() and c:IsLocation(OFF_FIELD) then return false end
	return c:IsOriginalCodeRule(e:GetLabelObject():GetLabel()) and (not c:IsOnField() or c:GetRealFieldID()>e:GetFieldID())
end
function s.aclimit(e,re,tp)
	local rc=re:GetHandler()
	return rc:IsLocation(OFF_FIELD) and rc:IsOriginalCodeRule(e:GetLabelObject():GetLabel())
end
function s.target(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return true end
	e:SetLabel(0)
	Duel.Hint(HINT_SELECTMSG,tp,HINTMSG_CODE)
	local ac=Duel.AnnounceCard(tp)
	Duel.SetTargetParam(ac)
	Duel.SetOperationInfo(0,CATEGORY_ANNOUNCE,nil,0,tp,ANNOUNCE_CARD)
end
function s.activate(e,tp,eg,ep,ev,re,r,rp)
	local ac=Duel.GetChainInfo(0,CHAININFO_TARGET_PARAM)
	e:SetLabel(ac)
	e:GetHandler():SetHint(CHINT_CARD,ac)
	Duel.AdjustInstantly(e:GetHandler())
end
